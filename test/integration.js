const expect = require("chai").expect;
const Fritz = require("../index.js").Fritz;
const FritzEmu = require("../index.js").FritzEmu;

/*Setup*/
const http = require("http");
const net = require("net");
const fs = require("fs");
//const { parse } = require('querystring');
const parser = require("../lib/xml2json.js");

const crypto = require("crypto");

const path = require("path");
console.log("PATH ist " + path.join(__dirname, "./data/"));

const xmlDevicesGroups = String(
  fs.readFileSync(path.join(__dirname, "./data/") + "test_api_response.xml")
);
//var xmlDevicesGroups = fs.readFileSync('./test.xml');

const xmlTemplate = String(
  fs.readFileSync(path.join(__dirname, "./data/") + "template_answer.xml")
);
const xmlTriggerlist = String(
  fs.readFileSync(path.join(__dirname, "./data/") + "getriggerlistinfos.xml")
);
const xmlTempStats = String(
  fs.readFileSync(
    path.join(__dirname, "./data/") + "devicestat_temp_answer.xml"
  )
);
const xmlPowerStats = String(
  fs.readFileSync(
    path.join(__dirname, "./data/") + "devicestat_power_answer.xml"
  )
);
const xmlColorDefaults = String(
  fs.readFileSync(path.join(__dirname, "./data/") + "color_defaults.xml")
);
const hkr_batt = fs.readFileSync(
  path.join(__dirname, "./data/") + "hkr_response.xml"
);
const guestWlan = fs.readFileSync(
  path.join(__dirname, "./data/") + "guest_wlan_form.xml"
);

const devices2json = parser.xml2json(xmlDevicesGroups);
const devices = []
  .concat((devices2json.devicelist || {}).device || [])
  .map((device) => {
    // remove spaces in AINs
    device.identifier = device.identifier.replace(/\s/g, "");
    return device;
  });
const groups = []
  .concat((devices2json.devicelist || {}).group || [])
  .map((group) => {
    // remove spaces in AINs
    group.identifier = group.identifier.replace(/\s/g, "");
    return group;
  });
const templates2json = parser.xml2json(xmlTemplate);
const templates = []
  .concat((templates2json.templatelist || {}).template || [])
  .map(function (template) {
    // remove spaces in AINs
    template.identifier = template.identifier.replace(/\s/g, "");
    return template;
  });

//apiresponse is the xml file with AINs not having the spaces inside
var apiresponse = {};
apiresponse["devicelist"] = { version: "1", device: devices, group: groups };
apiresponse["templatelist"] = { version: "1", template: templates };

/*Test*/
describe("Test of Fritzdect-AHA-API", () => {
  const port = 3333;
  before("start the FB emulation", () => {
    const emulation = new FritzEmu(
      port,
      false,
      xmlDevicesGroups,
      xmlTemplate,
      xmlTriggerlist,
      xmlColorDefaults,
      xmlTempStats,
      xmlPowerStats,
      guestWlan,
      hkr_batt
    );
    emulation.setupHttpServer(function () {});
  });
  var fritz;
  // if promise is returned = success
  it("should create a new fritzdect instance", function () {
    fritz = new Fritz(
      "admin",
      "password",
      "http://localhost:3333",
      false,
      null
    );
  });
  it("login success returns true", async () => {
    const result = await fritz.login_SID();
    //assert.equal(result, true);
    expect(result).to.equal(true);
  });
  it("function getUserPermissions()", async () => {
    const result = await fritz.getUserPermissions();
    //console.log('getUserPermissions result', result);
    const permissions =
      "<Name>Dial</Name><Access>2</Access><Name>App</Name><Access>2</Access><Name>HomeAuto</Name><Access>2</Access><Name>BoxAdmin</Name><Access>2</Access><Name>Phone</Name><Access>2</Access><Name>NAS</Name><Access>2</Access>";
    expect(result).to.eql(permissions);
    console.log("----------------------");
  });
  it("function getdevicelistinfos", async () => {
    const result = await fritz.getDeviceListInfos();
    const devicesgroups = parser.xml2json(result);
    const devices = []
      .concat((devicesgroups.devicelist || {}).device || [])
      .map((device) => {
        // remove spaces in AINs
        device.identifier = device.identifier.replace(/\s/g, "");
        return device;
      });
    const groups = []
      .concat((devicesgroups.devicelist || {}).group || [])
      .map((group) => {
        // remove spaces in AINs
        group.identifier = group.identifier.replace(/\s/g, "");
        return group;
      });
    const devicelist = apiresponse["devicelist"];
    expect({ version: "1", device: devices, group: groups }).to.eql(devicelist);
  });
  it("function gettemplatelistinfos", async () => {
    const result = await fritz.getTemplateListInfos();
    //console.log('gettemplatelistinfos result', result);
    const templatelist = apiresponse["templatelist"];
    expect(parser.xml2json(result).templatelist).to.eql(templatelist);
  });
  it("function gettriggerlistinfos", async () => {
    const result = await fritz.getTriggerListInfos();
    //console.log('gettriggerlistinfos result', result);
    const triggerlist = apiresponse["triggerlist"];
    expect(parser.xml2json(result).trigger).to.eql(triggerlist);
  });
  it("function getcolordefaults", async () => {
    const result = await fritz.getColorDefaults();
    //console.log('getcolordefaults result', result);
    const colordefaults = parser.xml2json(xmlColorDefaults);
    expect(parser.xml2json(result)).to.eql(colordefaults);
    //expect(result).to.eql(xmlColorDefaults);
  });
  it("function getdeviceinfos", async () => {
    const ain = "087610006161";
    const result = await fritz.getDeviceInfos(ain);
    const deviceinfo = apiresponse["devicelist"]["device"].filter(
      (device) => device.hasOwnProperty("switch") && device.identifier === ain
    );
    expect(parser.xml2json(result)).to.eql({ device: deviceinfo[0] });
  });
  it("function getbasicdevicestats Temp", async () => {
    const ain = "119600642220";
    const result = await fritz.getBasicDeviceStats(ain);
    const basicdevicestats = parser.xml2json(xmlTempStats);
    expect(parser.xml2json(result)).to.eql(basicdevicestats);
  });
  it("function getbasicdevicestats Power", async () => {
    const ain = "087610006161";
    const result = await fritz.getBasicDeviceStats(ain);
    const basicdevicestats = parser.xml2json(xmlPowerStats);
    expect(parser.xml2json(result)).to.eql(basicdevicestats);
  });
  it("function getswitchstate", async () => {
    const ain = "087610006161";
    const result = await fritz.getSwitchState(ain);
    //console.log('getSwitchState result', result);
    const switchstate = apiresponse["devicelist"]["device"]
      .filter(
        (device) => device.hasOwnProperty("switch") && device.identifier === ain
      )
      .map((device) => device.switch.state);
    expect(result).to.equal(switchstate[0]);
  });
  it("function getswitchpresent", async () => {
    const ain = "087610006161";
    const result = await fritz.getSwitchPresent(ain);
    //console.log('getswitchpresent result', result);
    const switchpresent = apiresponse["devicelist"]["device"]
      .filter(
        (device) =>
          device.hasOwnProperty("present") && device.identifier === ain
      )
      .map((device) => device.present);
    expect(result).to.equal(switchpresent[0]);
  });
  it("function getswitchpower", async () => {
    const ain = "087610006161";
    const result = await fritz.getSwitchPower(ain);
    //console.log('getswitchpower result', result);
    const switchpower = apiresponse["devicelist"]["device"]
      .filter(
        (device) =>
          device.hasOwnProperty("powermeter") && device.identifier === ain
      )
      .map((device) => device.powermeter.power);
    expect(result).to.equal(switchpower[0]);
  });
  it("function getswitchenergy", async () => {
    const ain = "087610006161";
    const result = await fritz.getSwitchEnergy(ain);
    //console.log('getswitchenergy result', result);
    const switchenergy = apiresponse["devicelist"]["device"]
      .filter(
        (device) =>
          device.hasOwnProperty("powermeter") && device.identifier === ain
      )
      .map((device) => device.powermeter.energy);
    expect(result).to.equal(switchenergy[0]);
  });
  it("function getswitchname", async () => {
    const ain = "087610006161";
    const result = await fritz.getSwitchName(ain);
    //console.log('getswitchname result', result);
    const switchname = apiresponse["devicelist"]["device"]
      .filter(
        (device) => device.hasOwnProperty("name") && device.identifier === ain
      )
      .map((device) => device.name);
    expect(result).to.equal(String(switchname[0]));
  });
  it("function gettemperature", async () => {
    const ain = "119600642220";
    const result = await fritz.getTemperature(ain);
    //console.log('gettemperature result', result);
    const temperature = apiresponse["devicelist"]["device"]
      .filter(
        (device) =>
          device.hasOwnProperty("temperature") && device.identifier === ain
      )
      .map((device) => device.temperature.celsius);
    expect(result).to.equal(temperature[0]);
  });
  it("function gethkrtsoll", async () => {
    const ain = "119600642220";
    const result = await fritz.getHkrTsoll(ain);
    //console.log('gethkrtsoll result', result);
    const tsoll = apiresponse["devicelist"]["device"]
      .filter(
        (device) => device.hasOwnProperty("hkr") && device.identifier === ain
      )
      .map((device) => device.hkr.tsoll);
    expect(result).to.equal(tsoll[0]);
  });
  it("function gethkrkomfort", async () => {
    const ain = "119600642220";
    const result = await fritz.getHkrKomfort(ain);
    //console.log('gethkrkomfort result', result);
    const komfort = apiresponse["devicelist"]["device"]
      .filter(
        (device) => device.hasOwnProperty("hkr") && device.identifier === ain
      )
      .map((device) => device.hkr.komfort);
    expect(result).to.equal(komfort[0]);
  });
  it("function gethkrabsenk", async () => {
    const ain = "119600642220";
    const result = await fritz.getHkrAbsenk(ain);
    //console.log('gethkrabsenk result', result);
    const absenk = apiresponse["devicelist"]["device"]
      .filter(
        (device) => device.hasOwnProperty("hkr") && device.identifier === ain
      )
      .map((device) => device.hkr.absenk);
    expect(result).to.equal(absenk[0]);
  });
  it("function getswitchlist", async () => {
    const result = await fritz.getSwitchList();
    //console.log('getswitchlist result', result);
    const switchlist = apiresponse["devicelist"]["device"]
      .filter((device) => device.hasOwnProperty("switch"))
      .map((device) => device.identifier)
      .concat(
        apiresponse["devicelist"]["group"]
          .filter((device) => device.hasOwnProperty("switch"))
          .map((device) => device.identifier)
      );
    //FB liefert kein array zurück, sondern ain über Komma getrennt
    //switchlist wäre ein array, über String() wird es vergleichbarer Text
    expect(result).to.eql(String(switchlist));
  });
  it("applytemplate", async () => {
    const ain = "tmp6F0093-39091EED0";
    const result = await fritz.applyTemplate(ain);
    expect(result).to.equal("60010");
  });
  it("setswitchon", async () => {
    const ain = "34:31:C1:AB:68:53";
    const result = await fritz.setSwitchOn(ain);
    expect(result).to.equal("1");
  });
  it("setswitchoff", async () => {
    const ain = "34:31:C1:AB:68:53";
    const result = await fritz.setSwitchOff(ain);
    expect(result).to.equal("0");
  });
  it("setswitchtoggle", async () => {
    const ain = "EF:C4:CC-900";
    const result = await fritz.setSwitchToggle(ain);
    expect(result).to.equal("0");
  });
  it("setsimpleonoff&onoff=1", async () => {
    const ain = "13077 0018976-1";
    const result = await fritz.setSimpleOn(ain);
    expect(result).to.equal("1");
  });
  it("setsimpleonoff&onoff=0", async () => {
    const ain = "123456789012-1";
    const result = await fritz.setSimpleOff(ain);
    expect(result).to.equal("0");
  });
  it("setsimpleonoff&onoff=2", async () => {
    const ain = "grp9CEFB6-3BDCFFC80";
    const result = await fritz.setSimpleToggle(ain);
    expect(result).to.equal("0");
  });
  it("sethkrtsoll", async () => {
    const ain = "11960 0642220";
    const temp = 23;
    const result = await fritz.setTempTarget(ain, temp);
    expect(result).to.equal("46");
  });
  it("sethkrboost", async () => {
    const ain = "11795 1033333";
    const now = new Date();
    const time = now.getTime() + 86410;
    let result = null;
    try {
      result = await fritz.setHkrBoost(ain, time);
    } catch (error) {
      result = error;
    }
    expect(result.status).to.equal(500);
  });
  it("sethkrwindowopen", async () => {
    const ain = "11795 1033333";
    const time = 1677538435;
    const result = await fritz.setWindowOpen(ain, time);
    expect(result).to.equal("1677538435");
  });
  it("setblind", async () => {
    const ain = "14276 0470139-1";
    const target = 55;
    const result = await fritz.setBlind(ain, target);
    expect(result).to.equal("55");
  });
  it("setlevel", async () => {
    const ain = "142760470139-1";
    const level = 55;
    const result = await fritz.setLevel(ain, level);
    expect(result).to.equal("55");
  });
  it("setlevelpercentage", async () => {
    const ain = "142760470139-1";
    const level = 23;
    const result = await fritz.setLevelPercentage(ain, level);
    expect(result).to.equal("23");
  });
  it("setcolortemperature", async () => {
    const ain = "13077 0018976-1";
    const temp = 3600;
    const result = await fritz.setColorTemperature(ain, temp);
    expect(result).to.equal("3400");
  });
  it("setcolor", async () => {
    const ain = "13077 0018976-1";
    const saturation = 188;
    const hue = 17;
    const result = await fritz.setColor(ain, saturation, hue);
    expect(result).to.equal("OK");
  });
  /*
	it('setunmappedcolor', async () => {
		const ain = '13077 0018976-1';
		const saturation = 200;
		const hue = 22;
		const result = await fritz.setUnmappedColor(ain, saturation, hue);
		expect(result).to.equal(false);
	});
	*/
  it("settriggeractive", async () => {
    const ain = "trg695F2D-3CBF1DC25";
    const active = "1";
    try {
      const result = await fritz.setTriggerActive(ain, active);
    } catch (error) {
      console.log(error);
      expect(result).to.equal(active);
    }
  });

  it("logout success returns true", async () => {
    const result = await fritz.logout_SID();
    expect(result).to.equal(false);
  });
});

describe("error handling", () => {
  it("sets ETIMEDOUT code on request timeouts", async () => {
    const sockets = new Set();
    const server = net.createServer((socket) => {
      sockets.add(socket);
      socket.on("close", () => sockets.delete(socket));
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    const fritz = new Fritz(
      "user",
      "pass",
      `http://127.0.0.1:${port}`,
      false,
      { timeout: 50 }
    );

    try {
      for (const call of [
        () => fritz.get_login_state(`http://127.0.0.1:${port}`),
        () =>
          fritz.send_response(`http://127.0.0.1:${port}`, "user", "response"),
        () =>
          fritz.fritzAHA_Request("/webservices/homeautoswitch.lua?0=0", `http://127.0.0.1:${port}`),
      ]) {
        let rejected;
        try {
          await call();
        } catch (err) {
          rejected = err;
        }
        expect(rejected).to.be.an("object");
        expect(rejected.error).to.be.an.instanceOf(Error);
        expect(rejected.error.message).to.equal("timeout");
        expect(rejected.error.code).to.equal("ETIMEDOUT");
      }
    } finally {
      for (const socket of sockets) {
        socket.destroy();
      }
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("returns statusCode instead of IncomingMessage on non-200 get_login_state response", async () => {
    const server = http.createServer((_req, res) => {
      res.statusCode = 503;
      res.end("unavailable");
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    const fritz = new Fritz("user", "pass", `http://127.0.0.1:${port}`, false);

    try {
      let rejected;
      try {
        await fritz.get_login_state(`http://127.0.0.1:${port}`);
      } catch (err) {
        rejected = err;
      }
      expect(rejected).to.be.an("object");
      expect(rejected.error).to.equal(503);
      expect(rejected.status).to.equal(503);
      expect(() => JSON.stringify(rejected)).to.not.throw();
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

// alte Fb prüfen
